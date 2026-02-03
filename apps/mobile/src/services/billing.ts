import { getSupabaseClient } from '@/services/supabase';
import { mapSupabaseFunctionError } from '@/lib/errors';

export type ReceiptValidationResult = {
  success: boolean;
  isPro: boolean;
  expiresAt?: string | null;
  productId?: string;
  isTrial?: boolean;
  cancelAtPeriodEnd?: boolean;
  billingStatus?: string;
};

export async function validateAppleReceipt(receiptData: string): Promise<ReceiptValidationResult> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.functions.invoke('validate-apple-receipt', {
    body: { receiptData },
  });

  if (error) throw mapSupabaseFunctionError(error);
  return data as ReceiptValidationResult;
}
