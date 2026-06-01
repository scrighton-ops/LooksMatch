module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
      "nativewind/babel"
    ]
    // NOTE: do NOT add the reanimated plugin manually on SDK 52+ —
    // babel-preset-expo handles it. Keep it last only if you downgrade.
  };
};
