import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { STORE_STORAGE_VERSION } from '../config/game';
import type { StepRewardTransaction } from '../domain/models';
import { mergeRewardTransactions } from '../domain/rewards';
import { toNonNegativeInteger } from '../domain/progression';
import { createStorageName, yomyomStorage } from './persist';

export interface BroccoliLedgerEntry {
  id: string;
  type: 'earn' | 'spend';
  amount: number;
  reason: string;
  idempotencyKey: string;
  relatedTransactionId?: string;
  createdAt: string;
}

export interface RewardStore {
  balance: number;
  totalEarned: number;
  totalSpent: number;
  transactions: StepRewardTransaction[];
  ledger: BroccoliLedgerEntry[];
  hasHydrated: boolean;
  grantTransactions: (
    transactions: readonly StepRewardTransaction[],
  ) => number;
  earnBroccoli: (
    amount: number,
    reason: string,
    idempotencyKey: string,
  ) => number;
  spendBroccoli: (amount: number, reason: string) => boolean;
  getEarnedForDate: (date: string) => number;
  reset: () => void;
  setHasHydrated: (value: boolean) => void;
}

const initialRewardState = {
  balance: 0,
  totalEarned: 0,
  totalSpent: 0,
  transactions: [] as StepRewardTransaction[],
  ledger: [] as BroccoliLedgerEntry[],
};

export const useRewardStore = create<RewardStore>()(
  persist(
    (set, get) => ({
      ...initialRewardState,
      hasHydrated: false,
      grantTransactions: (incoming) => {
        const state = get();
        const knownKeys = new Set(
          state.ledger.map((entry) => entry.idempotencyKey),
        );
        const fresh = incoming.filter(
          (transaction) => !knownKeys.has(transaction.idempotencyKey),
        );
        if (fresh.length === 0) {
          return 0;
        }

        const credited = fresh.reduce(
          (sum, transaction) =>
            sum + toNonNegativeInteger(transaction.broccoliEarned),
          0,
        );
        const entries: BroccoliLedgerEntry[] = fresh.map((transaction) => ({
          id: `ledger:${transaction.idempotencyKey}`,
          type: 'earn',
          amount: toNonNegativeInteger(transaction.broccoliEarned),
          reason: transaction.bonusType,
          idempotencyKey: transaction.idempotencyKey,
          relatedTransactionId: transaction.id,
          createdAt: transaction.processedAt,
        }));

        set({
          balance: state.balance + credited,
          totalEarned: state.totalEarned + credited,
          transactions: mergeRewardTransactions(
            state.transactions,
            fresh,
          ),
          ledger: [...state.ledger, ...entries],
        });
        return credited;
      },
      earnBroccoli: (amount, reason, idempotencyKey) => {
        const state = get();
        const safeAmount = toNonNegativeInteger(amount);
        if (
          safeAmount === 0 ||
          state.ledger.some(
            (entry) => entry.idempotencyKey === idempotencyKey,
          )
        ) {
          return 0;
        }

        const createdAt = new Date().toISOString();
        set({
          balance: state.balance + safeAmount,
          totalEarned: state.totalEarned + safeAmount,
          ledger: [
            ...state.ledger,
            {
              id: `ledger:${idempotencyKey}`,
              type: 'earn',
              amount: safeAmount,
              reason,
              idempotencyKey,
              createdAt,
            },
          ],
        });
        return safeAmount;
      },
      spendBroccoli: (amount, reason) => {
        const state = get();
        const safeAmount = toNonNegativeInteger(amount);
        if (safeAmount <= 0 || state.balance < safeAmount) {
          return false;
        }

        const createdAt = new Date().toISOString();
        const idempotencyKey = `spend:${Date.now()}:${state.ledger.length}`;
        set({
          balance: state.balance - safeAmount,
          totalSpent: state.totalSpent + safeAmount,
          ledger: [
            ...state.ledger,
            {
              id: `ledger:${idempotencyKey}`,
              type: 'spend',
              amount: safeAmount,
              reason,
              idempotencyKey,
              createdAt,
            },
          ],
        });
        return true;
      },
      getEarnedForDate: (date) =>
        get()
          .transactions.filter((transaction) => transaction.date === date)
          .reduce(
            (sum, transaction) => sum + transaction.broccoliEarned,
            0,
          ),
      reset: () => set(initialRewardState),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: createStorageName('rewards'),
      storage: yomyomStorage,
      version: STORE_STORAGE_VERSION,
      partialize: (state) => ({
        balance: state.balance,
        totalEarned: state.totalEarned,
        totalSpent: state.totalSpent,
        transactions: state.transactions,
        ledger: state.ledger,
      }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);

export const rewardStore = useRewardStore;
