module.exports = {
  // this is a node server, not code that runs in the browser
  env: {
    node: true,
    commonjs: true,
    es2021: true,
  },
  // eslint's standard set of bug-catching rules
  extends: "eslint:recommended",
  parserOptions: {
    ecmaVersion: 12,
  },
  rules: {
    // one "use strict"; at the top of each file
    strict: ["error", "global"],
  },
};
