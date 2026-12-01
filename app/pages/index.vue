<script setup lang="ts">
import SceneViewerUi from "@ogw_front/components/Scene/SceneViewerUi.vue";
import ScenesLayout from "@ogw_front/components/Scene/ScenesLayout.vue";
</script>

<template>
  <InfraConnected>
    <div class="w-100 h-100 fill-height">
      <ScenesLayout>
        <template #ui>
          <SceneViewerUi />
        </template>
      </ScenesLayout>
    </div>
  </InfraConnected>
</template>
