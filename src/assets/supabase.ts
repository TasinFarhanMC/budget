import type { SupabaseClient } from "@supabase/supabase-js";

export const supabaseUrl = 'https://mayhiqsvljlyvismbpio.supabase.co';
export const supabaseEncriptedAnonKey = '/aQQplXsdtCFpyMWsPGFonD9y/y/xhj55b4fB4l4bpV+RmafLi8lb+DuYylZreNbXA7QmA4PQzW+L3OQkhJRBkTKrYCqnzXbyV5SLz6GDutjRGXU++klNpjl';

function getFirstOfMonthUTC6(date: Date = new Date()): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  // Add 6 hours for UTC+6
  d.setUTCHours(d.getUTCHours() + 6);
  return d;
}

// Usage
const monthDate = getFirstOfMonthUTC6();
console.log(monthDate.toISOString()); // First day of the month at 00:00 UTC+6

export async function getCurrentBudgetId(supabase: SupabaseClient) {
  const monthDate = getFirstOfMonthUTC6(new Date());

  // Try to fetch budget
  const { data: budgets, error } = await supabase
    .from('budgets')
    .select('id')
    .eq('month', monthDate.toISOString().split('T')[0])
    .limit(1);

  if (error) throw error;

  if ((budgets ?? []).length > 0) return budgets[0].id;

  // Create budget if missing
  const { data: newBudget, error: insertError } = await supabase
    .from('budgets')
    .insert([{ month: monthDate.toISOString().split('T')[0] }])
    .select('id')
    .single();

  if (insertError) throw insertError;

  return newBudget.id;
}
