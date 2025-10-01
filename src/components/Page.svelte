<script lang="ts">
  import { onMount } from "svelte";
  import { decrypt } from "../assets/crypto";
  import {
    getCurrentBudgetId,
    supabaseEncriptedAnonKey,
    supabaseUrl,
  } from "../assets/supabase";
  import { createClient } from "@supabase/supabase-js";
  import type { SupabaseClient } from "@supabase/supabase-js";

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

  onMount(async () => {
    let anon_key = sessionStorage.getItem("anon_key");

    if (!anon_key) {
      let password = sessionStorage.getItem("password");
      if (password == null) {
        window.location.href = "/login";
        return;
      }

      try {
        anon_key = await decrypt(supabaseEncriptedAnonKey, password);
      } catch (e) {
        err = e as string;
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
      .eq("budget_id", id) // ← filter by budget_id
      .order("id", { ascending: true });

    err = error?.message ?? "";
    products = data ?? [];
    loading = false;
    calculateTotal();
  });

  async function addProduct() {
    try {
      const url = new URL(window.location.href);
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
    product[key] = value; // ✅ safe
    calculateTotal();

    // Update DB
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
</script>

<h2>Products</h2>

{#if loading}
  <p>Loading...</p>
{:else if products.length === 0}
  <p>No Products</p>
{:else}
  <button onclick={addProduct}>Add Product</button>
  {#if products.length === 0}
    <p>No Products</p>
  {:else}
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Name</th>
          <th>Quantity</th>
          <th>Unit Price</th>
          <th>Total Price</th>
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
                onblur={(e: Event) =>
                  updateProduct(
                    p,
                    "name",
                    (e.target as HTMLInputElement).value,
                  )}
              />
            </td>
            <td>
              <input
                type="number"
                min="0"
                bind:value={p.quantity}
                onblur={(e: Event) =>
                  updateProduct(
                    p,
                    "quantity",
                    Number((e.target as HTMLInputElement).value),
                  )}
              />
            </td>
            <td>
              <input
                type="number"
                min="0"
                step="0.01"
                bind:value={p.unit_price}
                onblur={(e: Event) =>
                  updateProduct(
                    p,
                    "unit_price",
                    Number((e.target as HTMLInputElement).value),
                  )}
              />
            </td>

            <td>{(p.quantity * p.unit_price).toFixed(2)}</td>
            <td><button onclick={() => deleteProduct(p)}>Delete</button></td>
          </tr>
        {/each}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="4"><strong>Total</strong></td>
          <td colspan="2"><strong>{totalSum.toFixed(2)}</strong></td>
        </tr>
      </tfoot>
    </table>
  {/if}
{/if}

{#if err}
  <p class="error" style="color: red;">{err}</p>
{/if}

<style>
  table {
    border-collapse: collapse;
    width: 100%;
    margin-top: 1rem;
  }
  th,
  td {
    border: 1px solid #ddd;
    padding: 0.5rem;
    text-align: left;
  }
  th {
    background-color: #f4f4f4;
  }
  tfoot {
    font-weight: bold;
  }
  input {
    width: 100%;
    box-sizing: border-box;
  }
  button {
    margin: 0.2rem;
  }
</style>
