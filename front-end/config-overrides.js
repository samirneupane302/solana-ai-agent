const webpack = require("webpack");

module.exports = function override(config, env) {
    // Completely exclude node_modules from source-map-loader
    config.module.rules = config.module.rules.map((rule) => {
        if (rule.enforce === "pre" && rule.use) {
            const useArray = Array.isArray(rule.use) ? rule.use : [rule.use];
            useArray.forEach((loader) => {
                if (loader.loader && loader.loader.includes("source-map-loader")) {
                    // Add exclude pattern for node_modules
                    rule.exclude = /node_modules/;
                    loader.options = {
                        ...loader.options,
                        filterSourceMappingUrl: (url, resourcePath) => {
                            // Double check: ignore source maps from node_modules
                            if (/node_modules/.test(resourcePath)) {
                                return false;
                            }
                            return true;
                        },
                    };
                }
            });
        }
        return rule;
    });

    // Add fallbacks for node polyfills (required for Solana web3.js and buffer)
    config.resolve.fallback = {
        ...config.resolve.fallback,
        buffer: require.resolve("buffer/"),
        crypto: require.resolve("crypto-browserify"),
        stream: require.resolve("stream-browserify"),
        process: require.resolve("process/browser"),
    };

    // Add plugins to provide global Buffer and process
    config.plugins = [
        ...config.plugins,
        new webpack.ProvidePlugin({
            Buffer: ["buffer", "Buffer"],
            process: "process/browser",
        }),
    ];

    return config;
};