<script setup lang="ts">
// The one place the app asks for durable storage (PLAN-008 Q2/Q5). It opens
// before the first write of a notebook, and never for a gallery tool, which
// writes nothing. The controller holds the write until the reader answers.
// After the answer the modal stays up on anything but a clean grant, to say
// what the reader loses and how to change it.
import type { StorageConsent } from "../data/persistence";

defineProps<{ consent: StorageConsent }>();
</script>

<template>
  <div v-if="consent.state.value !== 'idle'" class="scrim">
    <div class="sheet" role="dialog" aria-modal="true">
      <template v-if="consent.state.value === 'asking'">
        <h2>Keep your notebook in this browser?</h2>
        <p>
          A notebook is saved in this browser. It never goes to a server.
        </p>
        <p>
          If the disk fills, a browser can delete data that it thinks nobody
          uses. Durable storage tells this browser to keep your notebook.
        </p>
        <p class="aside">
          Your notebook saves either way. Export writes a file that you own.
        </p>
        <div class="row">
          <button class="primary" @click="consent.answer(true)">
            Keep my work
          </button>
          <button class="quiet" @click="consent.answer(false)">Not now</button>
        </div>
      </template>

      <template v-else>
        <template v-if="consent.outcome.value === 'persisted'">
          <h2>This browser already keeps your notebook.</h2>
          <p>Durable storage is on. You do not need to do anything.</p>
        </template>
        <template v-else>
          <h2>Your notebook saves, but it is not protected.</h2>
          <p v-if="consent.outcome.value === 'refused'">
            You said no, so this browser can delete the notebook when the disk
            fills.
          </p>
          <p v-else-if="consent.outcome.value === 'denied'">
            This browser refused durable storage. It can delete the notebook
            when the disk fills.
          </p>
          <p v-else>
            This browser offers no durable storage. It can delete the notebook
            when the disk fills.
          </p>
          <p>
            To turn it on in Firefox, open the padlock in the address bar and
            allow persistent storage. Chrome and Edge decide by themselves and
            offer no switch.
          </p>
          <p class="aside">
            Export is the sure way to keep your work. It writes a file that you
            own, and no browser can delete it.
          </p>
        </template>
        <div class="row">
          <button class="primary" @click="consent.dismiss()">Close</button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.scrim {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(0, 0, 0, 0.32);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.sheet {
  max-width: 460px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.22);
  padding: 20px 22px;
}
h2 {
  font-size: var(--fs-xl);
  font-weight: 600;
  letter-spacing: -0.01em;
  margin: 0 0 10px;
}
p {
  font-size: var(--fs-base);
  line-height: 1.5;
  color: var(--ink2);
  margin: 0 0 10px;
}
.aside {
  font-size: var(--fs-md);
  border-top: 1px solid var(--line-soft);
  padding-top: 10px;
}
.row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 16px;
}
button {
  font: inherit;
  font-size: var(--fs-md);
  border-radius: 6px;
  padding: 8px 14px;
  cursor: pointer;
}
.primary {
  font-weight: 600;
  color: var(--surface);
  background: var(--accent);
  border: none;
}
.primary:hover {
  filter: brightness(1.08);
}
.quiet {
  color: var(--ink2);
  background: none;
  border: 1px solid var(--line);
}
.quiet:hover {
  color: var(--ink);
  border-color: var(--ink2);
}
</style>
