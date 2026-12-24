<!-- VoipAppz phone in a Vue 3 app. -->
<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';

const PHONE = 'https://voipappz.github.io';
const src = `${PHONE}/phone/frame.html?origin=${window.location.origin}`;
const frame = ref(null);
const ready = ref(false);
const call = ref(null);

// The phone reports sign-in and every call.
const onMessage = (event) => {
  if (event.origin !== PHONE || event.source !== frame.value?.contentWindow) return;
  if (event.data.type === 'voipappz-status') ready.value = event.data.ready;
  if (event.data.type === 'voipappz-call') call.value = event.data.call;
};
onMounted(() => window.addEventListener('message', onMessage));
onBeforeUnmount(() => window.removeEventListener('message', onMessage));

// Click to call.
const dial = (number) => frame.value.contentWindow.postMessage({ type: 'voipappz-dial', number }, PHONE);
</script>

<template>
  <div style="display: flex; gap: 24px; align-items: flex-start">
    <iframe ref="frame" title="Phone" allow="microphone; autoplay" :src="src"
      style="border: 0; border-radius: 12px; width: 340px; height: 620px" />
    <div>
      <button type="button" :disabled="!ready" @click="dial('100')">Call Dana (100)</button>
      <p role="status">{{ call ? `${call.remote}: ${call.state}` : ready ? 'Ready' : 'Sign in on the phone' }}</p>
    </div>
  </div>
</template>
