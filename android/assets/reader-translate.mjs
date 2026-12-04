import { env, pipeline } from './vendor/transformers.min.js';
import { formatTranslation, simplifySource } from './reading-translation.mjs';

env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = new URL('./models/', location.href).href;
env.useBrowserCache = false;
env.backends.onnx.wasm.wasmPaths = new URL('./vendor/', location.href).href;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;

let model;
let latest;
let queue = Promise.resolve();

async function translate({ id, sentences }) {
  if (id !== latest) return;
  try {
    if (!model) model = await pipeline('translation', 'opus-mt-en-zh', { dtype: 'q8', device: 'wasm' });
    const translated = [];
    for (const sentence of sentences) {
      if (id !== latest) return;
      const [output] = await model(`>>cmn_Hans<< ${simplifySource(sentence)}`, { max_new_tokens: 180, num_beams: 1 });
      translated.push(formatTranslation(sentence, output.translation_text));
      if (id === latest) postMessage({ id, text: translated.join('\n') + (translated.length < sentences.length ? '\n\n正在翻译后续段落…' : '') });
    }
  } catch (error) {
    console.error(error);
    if (id === latest) postMessage({ id, error: error.message || String(error) });
  }
}

self.onmessage = ({ data }) => {
  latest = data.id;
  if (data.sentences) queue = queue.then(() => translate(data));
};
