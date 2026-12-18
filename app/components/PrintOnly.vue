<script setup lang="ts">
// Its content replaces the whole app on paper, over as many pages as it needs, and never shows on screen
</script>

<template>
  <Teleport to="body">
    <div class="print-only">
      <slot />
    </div>
  </Teleport>
</template>

<!-- Not scoped: hides the rest of the page -->
<style>
.print-only {
  display: none;
}

@media print {
  /* An open dialog fixes and clips the page */
  html:has(body > .print-only),
  body:has(> .print-only) {
    position: static !important;
    height: auto !important;
    overflow: visible !important;
    background: none !important;
  }

  body:has(> .print-only) > :not(.print-only) {
    display: none !important;
  }

  /* Black on white, whatever the theme */
  body > .print-only {
    display: block;
    color: #000;
    --v-theme-on-surface: 0, 0, 0;
    --v-theme-surface-light: 240, 240, 240;
    --v-theme-accent: 0, 0, 0;
    --v-border-color: 0, 0, 0;
    --v-border-opacity: 0.2;
  }
}
</style>
