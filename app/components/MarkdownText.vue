<script setup lang="ts">
import { renderMarkdown } from "@vease/utils/markdown";

// Long Markdown text in the brand typography: Urbanist headings, hairlines and tone on tone tables
interface Props {
  source: string;
}
const { source } = defineProps<Props>();

const html = computed(() => renderMarkdown(source));
</script>

<template>
  <!-- oxlint-disable-next-line vue/no-v-html -- renderMarkdown escapes the HTML of the source -->
  <div class="markdown-text" v-html="html" />
</template>

<style scoped>
.markdown-text {
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.9375rem;
  line-height: 1.6;
  overflow-wrap: break-word;
  user-select: text;
}

/* The app turns the selection off on every element */
.markdown-text :deep(*) {
  user-select: text;
}

.markdown-text > :deep(:first-child) {
  margin-top: 0;
  padding-top: 0;
  border-top: none;
}

.markdown-text > :deep(:last-child) {
  margin-bottom: 0;
}

.markdown-text :deep(:is(h1, h2, h3, h4)) {
  font-weight: 600;
  line-height: 1.25;
}

.markdown-text :deep(h1) {
  margin: 0 0 16px;
  font-size: 1.5rem;
}

.markdown-text :deep(h2) {
  margin: 32px 0 12px;
  padding-top: 24px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  font-size: 1.25rem;
}

.markdown-text :deep(:is(h3, h4)) {
  margin: 20px 0 8px;
  font-size: 1.0625rem;
}

.markdown-text :deep(:is(p, ul, ol, table, blockquote)) {
  margin: 0 0 12px;
}

.markdown-text :deep(:is(ul, ol)) {
  padding-left: 24px;
}

.markdown-text :deep(li) {
  margin-bottom: 4px;
}

.markdown-text :deep(li::marker) {
  color: rgb(var(--v-theme-accent));
}

.markdown-text :deep(a) {
  color: inherit;
  text-decoration-color: rgb(var(--v-theme-accent));
  text-underline-offset: 3px;
}

.markdown-text :deep(table) {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

.markdown-text :deep(:is(th, td)) {
  padding: 8px 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  text-align: left;
  vertical-align: top;
}

.markdown-text :deep(th) {
  background: rgb(var(--v-theme-surface-light));
  font-weight: 600;
}

.markdown-text :deep(blockquote) {
  padding-left: 16px;
  border-left: 2px solid rgb(var(--v-theme-accent));
}

.markdown-text :deep(hr) {
  margin: 24px 0;
  border: none;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
</style>
