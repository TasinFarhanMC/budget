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
    // Clear stored password and session data
    localStorage.removeItem("password");
    sessionStorage.clear();

    // Redirect to login page
    window.location.href = "/login";
  }
</script>

<!-- Floating Header -->
<div class="floating-header">
  <button
    class="primary left"
    onclick={() => (window.location.href = "/budgets")}
  >
    Budgets
  </button>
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
                step="0.01"
                bind:value={p.unit_price}
                onblur={(e) => onUnitPriceBlur(p, e)}
              />
            </td>
            <td>{(p.quantity * p.unit_price).toFixed(2)}</td>
            <td
              ><button class="danger" onclick={() => deleteProduct(p)}
                >Delete</button
              ></td
            >
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <!-- Floating Footer -->
  <div class="floating-footer">
    <strong>Total: {totalSum.toFixed(2)}</strong>
  </div>
{/if}

{#if err}
  <p class="error">{err}</p>
{/if}

<style>
  .floating-footer {
    position: sticky;
    bottom: 0;
    z-index: 100;
    background: #fff;
    padding: 0.75rem 1rem;
    border-top: 1px solid #ccc;
    font-weight: bold;
    text-align: right;
    box-shadow: 0 -2px 4px rgba(0, 0, 0, 0.05);
  }

  .table-wrapper {
    overflow-x: auto;
    margin-top: 0.5rem;
    margin-bottom: 2.5rem;
  }

  /* Make table width scale on mobile */
  table {
    border-collapse: collapse;
    width: 100%;
    max-width: 100%; /* prevent overflow */
    table-layout: auto; /* let columns shrink naturally */
  }

  /* Cells should scale with the table */
  th,
  td {
    border: 1px solid #ddd;
    padding: 0.3rem 0.5rem;
    text-align: left;
    word-break: break-word; /* wrap long text */
  }

  /* Inputs scale to fill their cell but remain usable */
  input {
    width: 100%;
    max-width: 100%;
    min-width: 50px;
    box-sizing: border-box;
    padding: 0.3rem 0.5rem;
  }

  /* Optional: make table scroll horizontally on very small screens */
  @media (max-width: 480px) {
    table {
      display: block;
      overflow-x: auto;
      white-space: nowrap;
    }
  }

  /* Make inputs scale with screen width on mobile */
  @media (max-width: 600px) {
    input {
      max-width: 100px; /* reduce max width on small screens */
      min-width: 50px; /* maintain usability */
    }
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

  .error {
    color: red;
    margin-top: 1rem;
  }

  .no-products {
    margin-top: 2rem;
  }

  @media (max-width: 480) {
    table {
      font-size: 0.8rem;
    }
    th,
    td {
      padding: 0.4rem 0.6rem;
    }
    button {
      padding: 0.4rem 0.8rem;
      font-size: 0.8rem;
    }
    table {
      display: block;
      overflow-x: auto;
      white-space: nowrap;
    }
  }

  .floating-header {
    position: sticky;
    top: 0;
    z-index: 100;
    display: flex;
    align-items: center;
    justify-content: space-between; /* distribute buttons */
    padding: 0.5rem 1rem;
    background: #fff;
    border-bottom: 1px solid #ccc;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
    flex-wrap: wrap; /* allow wrapping on small screens */
  }

  .floating-header button {
    margin: 0.25rem;
    flex: 1 1 auto;
    max-width: 300px;
  }

  .floating-header button.middle {
    text-align: center;
  }
</style>
