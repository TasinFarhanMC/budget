<script lang="ts">
  import { onMount } from "svelte";
  import { createClient } from "@supabase/supabase-js";
  import { supabaseUrl, supabaseEncriptedAnonKey } from "../assets/supabase";
  import { decrypt } from "../assets/crypto";

  type Budget = {
    id: number;
    month: string;
  };

  let budgets: Budget[] = $state([]);
  let filteredBudgets: Budget[] = $state([]);
  let selectedYear = $state(new Date().getFullYear());
  let years: number[] = $state([]);
  let err = $state("");
  let loading = $state(true);
  let supabase: ReturnType<typeof createClient>;

  onMount(async () => {
    let anon_key = sessionStorage.getItem("anon_key");
    if (!anon_key) {
      const password = sessionStorage.getItem("password");
      if (!password) {
        window.location.href = "/login";
        return;
      }

      try {
        anon_key = await decrypt(supabaseEncriptedAnonKey, password);
      } catch (e: unknown) {
        err = e instanceof Error ? e.message : String(e);
        return;
      }
    }

    supabase = createClient(supabaseUrl, anon_key);

    const { data, error } = await supabase
      .from("budgets")
      .select("id, month")
      .order("month", { ascending: false }); // latest first

    if (error) {
      err = error.message;
      loading = false;
      return;
    }

    budgets = data ?? [];

    // Extract unique years from budgets
    const budgetYears = new Set<number>();
    budgets.forEach((b) => budgetYears.add(new Date(b.month).getFullYear()));
    years = Array.from(budgetYears).sort((a, b) => b - a); // latest year first

    filterBudgets();
    loading = false;
  });

  function goToBudget(budget: Budget) {
    const url = new URL(window.location.href);
    url.searchParams.set("id", budget.id.toString());
    window.history.replaceState({}, "", `/?${url.searchParams.toString()}`);
    window.location.reload();
  }

  function filterBudgets() {
    filteredBudgets = budgets
      .filter((b) => new Date(b.month).getFullYear() === selectedYear)
      .sort(
        (a, b) => new Date(b.month).getTime() - new Date(a.month).getTime(),
      ); // latest month first
  }
</script>

<h2>Past Months</h2>

{#if loading}
  <p>Loading...</p>
{:else if budgets.length === 0}
  <p>No budgets found.</p>
{:else}
  <label>
    Year:
    <select bind:value={selectedYear} on:change={filterBudgets}>
      {#each years as y}
        <option value={y}>{y}</option>
      {/each}
    </select>
  </label>

  {#if filteredBudgets.length === 0}
    <p>No months for {selectedYear}.</p>
  {:else}
    <div class="month-list">
      {#each filteredBudgets as budget}
        <div class="month-item" on:click={() => goToBudget(budget)}>
          {new Date(budget.month).toLocaleString("default", { month: "long" })}
        </div>
      {/each}
    </div>
  {/if}
{/if}

{#if err}
  <p class="error">{err}</p>
{/if}

<style>
  label {
    display: block;
    margin-bottom: 1rem;
  }

  select {
    padding: 0.5rem;
    margin-left: 0.5rem;
  }

  .month-list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .month-item {
    background: #f0f0f0;
    padding: 0.75rem 1rem;
    border-radius: 6px;
    cursor: pointer;
    user-select: none;
    transition: background 0.2s;
  }

  .month-item:hover {
    background: #e0e0e0;
  }
</style>
