<template>
  <div class="pdf-viewer">
    <canvas ref="canvasRef" class="w-full"></canvas>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.entry';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

const props = defineProps<{ src: string }>();
const canvasRef = ref<HTMLCanvasElement>();

async function renderPdf() {
  if (!canvasRef.value || !props.src) return;
  const loadingTask = pdfjsLib.getDocument(props.src);
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 1.5 });
  const canvas = canvasRef.value;
  const context = canvas.getContext('2d');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvasContext: context!, viewport }).promise;
}

onMounted(renderPdf);
watch(() => props.src, renderPdf);
</script>

<style scoped>
.pdf-viewer {
  width: 100%;
  height: 100%;
  overflow: auto;
}
</style>