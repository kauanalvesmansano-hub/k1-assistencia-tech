// Número do build vem do GitHub Actions: cada build novo tem versionCode maior (necessário para atualizar)
module.exports = ({ config }) => {
  const build = Number(process.env.BUILD_NUMBER || 1);
  return {
    ...config,
    android: {
      ...config.android,
      versionCode: build,
      permissions: [...((config.android && config.android.permissions) || []), 'REQUEST_INSTALL_PACKAGES'],
    },
    extra: { ...(config.extra || {}), build },
  };
};
