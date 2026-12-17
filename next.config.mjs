export default {
  serverExternalPackages: [
    "@huggingface/transformers",
    "onnxruntime-node",
    "sharp",
  ],
  outputFileTracingExcludes: {
    "/*": [
      "node_modules/onnxruntime-node/bin/napi-v3/{win32,darwin}/**/*",
      "node_modules/onnxruntime-node/bin/napi-v3/linux/arm64/**/*",
      "node_modules/onnxruntime-web/dist/*.wasm",
      "node_modules/onnxruntime-node/bin/napi-v3/linux/x64/*cuda*",
    ],
  },
  outputFileTracingIncludes: {
    "/api/requests": [
      "./node_modules/onnxruntime-node/bin/napi-v3/linux/x64/*.node",
      "./node_modules/onnxruntime-node/bin/napi-v3/linux/x64/libonnxruntime.so.1",
    ],
  },
};
