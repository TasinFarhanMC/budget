<script lang="ts">
  import { supabaseEncriptedAnonKey } from "../assets/supabase";
  import { decrypt } from "../assets/crypto.ts";

  let redirect = "/";
  let password = $state("");
  let remember = $state(false);
  let error = $state("");

  async function handleLogin() {
    try {
      const anon_key = await decrypt(supabaseEncriptedAnonKey, password);
      sessionStorage.setItem("anon_key", anon_key);

      if (remember) {
        localStorage.setItem("password", password);
      }

      window.location.href = redirect;
    } catch (e) {
      error = e as string;
    }
  }
</script>

<div>
  <input
    class="password"
    type="password"
    bind:value={password}
    placeholder="Enter Password"
  />
  <button onclick={handleLogin}>Login</button>

  <label class="remember">
    <input type="checkbox" bind:checked={remember} />
    Remember Me
  </label>

  {#if error}
    <p class="error" style="color: red;">{error}</p>
  {/if}
</div>
