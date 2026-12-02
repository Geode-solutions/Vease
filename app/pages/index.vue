<script setup lang="ts">
import ViewerHostUi from "@ogw_front/components/Viewers/ViewerHostUi.vue";
import ViewersLayout from "@ogw_front/components/Viewers/ViewersLayout.vue";
</script>

<template>
  <InfraConnected>
    <div class="w-100 h-100 fill-height">
      <ViewersLayout>
        <template #ui>
          <ViewerHostUi />
        </template>
      </ViewersLayout>
    </div>
  </InfraConnected>
</template>
