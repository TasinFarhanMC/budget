<script lang="ts">
  import { onMount } from "svelte";
  import { createClient, type SupabaseClient } from "@supabase/supabase-js";
  import {
    supabaseUrl,
    supabaseEncriptedAnonKey,
    getCurrentBudgetId,
  } from "../assets/supabase";
  import { decrypt } from "../assets/crypto";

  type Product = {
    id: number;
    budget_id: number;
    name: string;
    quantity: number;
    unit_price: number;
  };

  let products: Product[] = $state([]);
  let totalSum = $state(0);
  let err = $state("");
  let loading = $state(true);
  let id = $state(0);
  let supabase: SupabaseClient;

  function calculateTotal() {
    totalSum = products.reduce((sum, p) => sum + p.quantity * p.unit_price, 0);
  }

  function onNameBlur(p: Product, e: Event) {
    updateProduct(p, "name", (e.target as HTMLInputElement).value);
  }

  function onQuantityBlur(p: Product, e: Event) {
    updateProduct(p, "quantity", Number((e.target as HTMLInputElement).value));
  }

  function onUnitPriceBlur(p: Product, e: Event) {
    updateProduct(
      p,
      "unit_price",
      Number((e.target as HTMLInputElement).value),
    );
  }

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

    const url = new URL(window.location.href);
    const params = url.searchParams;
    id = Number(params.get("id")) || (await getCurrentBudgetId(supabase));
    params.set("id", id.toString());
    window.history.replaceState({}, "", `${url.pathname}?${params.toString()}`);

    const { data, error } = await supabase
      .from("products")
      .select("id, budget_id, name, quantity, unit_price")
      .eq("budget_id", id)
      .order("id", { ascending: true });

    err = error?.message ?? "";
    products = data ?? [];
    loading = false;
    calculateTotal();
  });

  async function addProduct() {
    try {
      const { data, error } = await supabase
        .from("products")
        .insert([{ budget_id: id, name: "", quantity: 0, unit_price: 0 }])
        .select("*")
        .single();
      if (error) throw error;
      products = [...products, data];
      calculateTotal();
    } catch (e) {
      err = (e as any)?.message ?? String(e);
    }
  }

  async function deleteProduct(product: Product) {
    try {
      const { error } = await supabase
        .from("products")
        .delete()
        .eq("id", product.id);
      if (error) throw error;
      products = products.filter((p) => p.id !== product.id);
      calculateTotal();
    } catch (e) {
      err = (e as any)?.message ?? String(e);
    }
  }

  async function updateProduct<K extends keyof Product>(
    product: Product,
    key: K,
    value: Product[K],
  ) {
    product[key] = value;
    calculateTotal();
    try {
      const { error } = await supabase
        .from("products")
        .update({ [key]: value })
        .eq("id", product.id);
      if (error) throw error;
    } catch (e) {
      err = (e as any)?.message ?? String(e);
    }
  }

  function logout() {
    localStorage.removeItem("password");
    sessionStorage.clear();
    window.location.href = "/login";
  }
</script>

<div class="floating-header">
  <button
    class="primary left"
    onclick={() => (window.location.href = "/budgets")}>Budgets</button
  >
  <button class="primary middle" onclick={addProduct}>Add Product</button>
  <button class="primary right" onclick={logout}>Logout</button>
</div>

{#if loading}
  <p>Loading...</p>
{:else if products.length === 0}
  <p class="no-products">No Products</p>
{:else}
  <div class="table-wrapper">
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Name</th>
          <th>Quantity</th>
          <th>Unit Price</th>
          <th>Total</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {#each products as p, i}
          <tr>
            <td>{i + 1}</td>
            <td>
              <input
                type="text"
                bind:value={p.name}
                onblur={(e) => onNameBlur(p, e)}
              />
            </td>
            <td>
              <input
                type="number"
                min="0"
                bind:value={p.quantity}
                onblur={(e) => onQuantityBlur(p, e)}
              />
            </td>
            <td>
              <input
                type="number"
                min="0"
                step="1"
                bind:value={p.unit_price}
                onblur={(e) => onUnitPriceBlur(p, e)}
              />
            </td>
            <td>{(p.quantity * p.unit_price).toFixed(0)}</td>
            <td
              ><button class="danger small" onclick={() => deleteProduct(p)}
                >Delete</button
              ></td
            >
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <div class="floating-footer">
    <strong>Total: {totalSum.toFixed(0)}</strong>
  </div>
{/if}

{#if err}
  <p class="error">{err}</p>
{/if}

<style>
  .floating-footer,
  .floating-header {
    position: sticky;
    z-index: 100;
    background: #fff;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  }

  .floating-footer {
    bottom: 0;
    padding: 0.75rem 1rem;
    border-top: 1px solid #ccc;
    font-weight: bold;
    text-align: right;
  }

  .floating-header {
    top: 0;
    padding: 0.5rem 1rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
  }

  .floating-header button {
    margin: 0.25rem;
    flex: 1 1 auto;
    max-width: 300px;
  }

  .floating-header button.middle {
    text-align: center;
  }

  .table-wrapper {
    overflow-x: auto;
    margin-top: 0.5rem;
    margin-bottom: 2.5rem;
  }

  table {
    border-collapse: collapse;
    width: 100%;
    max-width: 100%;
    table-layout: auto;
  }

  th,
  td {
    border: 1px solid #ddd;
    padding: 0.3rem 0.5rem;
    text-align: left;
    word-break: break-word;
  }

  input[type="text"] {
    width: calc(100% - 10px);
    padding: 0.3rem 0.5rem;
    box-sizing: border-box;
  }

  input[type="number"] {
    width: 60px;
    padding: 0.2rem 0.3rem;
    box-sizing: border-box;
  }

  button {
    padding: 0.5rem 1rem;
    border: none;
    border-radius: 6px;
    cursor: pointer;
    font-weight: bold;
  }

  button.primary {
    background-color: #4f46e5;
    color: white;
  }
  button.primary:hover {
    background-color: #4338ca;
  }
  button.danger {
    background-color: #ef4444;
    color: white;
  }
  button.danger:hover {
    background-color: #dc2626;
  }
  button.danger.small {
    padding: 0.25rem 0.5rem;
    font-size: 0.8rem;
  }

  .error {
    color: red;
    margin-top: 1rem;
  }
  .no-products {
    margin-top: 2rem;
  }

  @media (max-width: 500px) {
    table {
      display: block;
      overflow-x: auto;
      white-space: nowrap;
    }
    input[type="number"] {
      width: 50px;
    }
  }
</style>
