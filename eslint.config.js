import { defineConfig, globalIgnores } from "eslint/config"
import js from "@eslint/js"
import ts from "typescript-eslint"
import stylistic from "@stylistic/eslint-plugin"




// eslint --fix  with CI/CD



// About Prettier:
// Prettier destroys intentional whitespaces & newlines
// that are meant for splitting code blocks and for better readability.
// ESLint Stylistic replaces Prettier as it can fix rules.




const sSxFiles = ["**/*.{js,jsx,mjs,mjsx,cjs,ts,tsx,mts,mtsx,cts}"]

export default defineConfig([
  // JavaScript + TypeScript ESLint (@eslint/js, typescript-eslint)
  // pnpm add --D @eslint/js typescript-eslint
  ...(() => {
    const files = sSxFiles
    return [
      {
        extends: [js.configs.recommended, ts.configs.recommended],
        files,
      },
      {
        files,
        rules: {
          "no-async-promise-executor": "off",
          "no-constant-binary-expression": "warn",
          "no-constant-condition": "warn",
          "no-empty": "off",
          "no-empty-pattern": "off",
          "no-empty-static-block": "off",
          "no-self-assign": "off",
          "no-unexpected-multiline": "off",
          "no-unused-expressions": "off",
          "no-useless-assignment": "off",
          
          "prefer-const": "off",
          
          "@typescript-eslint/no-unused-expressions": "off",
          "@typescript-eslint/ban-ts-comment": "off",
          "@typescript-eslint/no-unused-vars": "off",
          "@typescript-eslint/ban-types": "off",
          "@typescript-eslint/no-explicit-any": "off",
          "@typescript-eslint/no-namespace": ["error", {
            allowDeclarations: false,
            allowDefinitionFiles: true,
          }],
          "@typescript-eslint/no-empty-object-type": "off",
          "@typescript-eslint/no-unsafe-function-type": "error",
        },
      },
    ]
  })(),
  
  

  
  // Stylistic ESLint (@stylistic/eslint-plugin)
  // pnpm add --D @stylistic/eslint-plugin
  // Configuration factory:
  // https://eslint.style/guide/config-presets
  // Config factory to all rules:
  // https://github.com/eslint-stylistic/eslint-stylistic/blob/main/packages/eslint-plugin/configs/customize.ts
  // All rules:
  // https://eslint.style/rules
  // Code style rules.
  stylistic.configs.customize({
    indent: 2,
    quotes: "double",
    semi: false,
    jsx: false,
    arrowParens: false,
    braceStyle: "stroustrup",
    blockSpacing: true,
    quoteProps: "as-needed",
    commaDangle: "always-multiline",
    severity: "error",
    experimental: false,
  }),
  {
    plugins: { "@stylistic": stylistic },
    rules: {
      "@stylistic/array-bracket-newline": ["error", "consistent"],
      "@stylistic/array-bracket-spacing": ["error", "never"],
      "@stylistic/array-element-newline": "off",
      
      "@stylistic/arrow-parens": "off",
      "@stylistic/arrow-spacing": ["error", { before: true, after: true }],
      
      "@stylistic/block-spacing": ["error", "always"],
      "@stylistic/brace-style": ["error", "stroustrup", { allowSingleLine: true }],
      
      "@stylistic/comma-dangle": ["error", {
        arrays: "always-multiline",
        objects: "always-multiline",
        imports: "always-multiline",
        exports: "always-multiline",
        functions: "never",
        importAttributes: "always-multiline",
        dynamicImports: "always-multiline",
        enums: "always-multiline",
        generics: "only-multiline",
        tuples: "always-multiline",
      }],
      "@stylistic/comma-spacing": ["error", { before: false, after: true }],
      "@stylistic/comma-style": ["error", "last"],
      
      "@stylistic/computed-property-spacing": ["error", "never"],
      "@stylistic/curly-newline": ["error", { consistent: true }],
      
      "@stylistic/dot-location": ["error", "property"],
      
      "@stylistic/eol-last": ["error", "always"],
      
      "@stylistic/function-call-argument-newline": "off",
      "@stylistic/function-call-spacing": ["error", "never"],
      "@stylistic/function-paren-newline": "off",
      
      "@stylistic/generator-star-spacing": ["error", {
        before: false, after: true,
        named: { before: false, after: true },
        anonymous: { before: false, after: false },
        method: { before: false, after: false },
        shorthand: { before: false, after: false },
      }],
      
      "@stylistic/implicit-arrow-linebreak": ["error", "beside"],
      
      // https://eslint.style/rules/js/indent
      "@stylistic/indent": ["error", 2, {
        // https://eslint.org/docs/latest/extend/selectors
        // https://astexplorer.net/ config: lang: JavaScript, parser: @typescript-eslint/parser
        // Array of selectors with AST tokens
        ignoredNodes: [
          // 'TsModuleBlock > BlockStatement',
          // 'TSMappedType > TSConditionalType',
        ],
        // numbers are multipliers for base indent
        SwitchCase: 1,
        VariableDeclarator: 1,
        outerIIFEBody: 1,
        MemberExpression: 1,
        FunctionDeclaration: { parameters: 1, body: 1, returnType: 1 },
        FunctionExpression: { parameters: 1, body: 1, returnType: 1 },
        StaticBlock: { body: 1 },
        CallExpression: { arguments: 1 },
        ArrayExpression: 1,
        ObjectExpression: 1,
        ImportDeclaration: 1,
        flatTernaryExpressions: true,
        offsetTernaryExpressions: false,
        assignmentOperator: 1,
        ignoreComments: false,
      }],
      "@stylistic/indent-binary-ops": ["error", 2],
      
      "@stylistic/key-spacing": ["error", {
        beforeColon: false,
        afterColon: true,
        mode: "strict",
      }],
      "@stylistic/keyword-spacing": ["error", { before: true, after: true }],
      
      "@stylistic/line-comment-position": "off",
      // Git controls linebreaks
      "@stylistic/linebreak-style": "off",
      "@stylistic/lines-around-comment": "off",
      "@stylistic/lines-between-class-members": "off",
      // 'off' - Rule works strange
      "@stylistic/list-style": "off",
      
      "@stylistic/max-len": ["error", {
        code: 100,
        tabWidth: 2,
        comments: 100,
        ignoreComments: false,
        ignoreTrailingComments: true,
        ignoreUrls: true,
        ignoreStrings: false,
        ignoreTemplateLiterals: false,
        ignoreRegExpLiterals: false,
      }],
      "@stylistic/max-statements-per-line": "off",
      
      "@stylistic/member-delimiter-style": ["error", {
        multiline: { delimiter: "none", requireLast: true },
        singleline: { delimiter: "comma", requireLast: false },
      }],
      "@stylistic/multiline-comment-style": "off",
      "@stylistic/multiline-ternary": "off",
      
      "@stylistic/new-parens": ["error", "always"],
      "@stylistic/newline-per-chained-call": ["error", { ignoreChainWithDepth: 5 }],
      
      "@stylistic/no-confusing-arrow": "off",
      "@stylistic/no-extra-parens": "off",
      "@stylistic/no-extra-semi": "off",
      "@stylistic/no-floating-decimal": "error",
      "@stylistic/no-mixed-operators": "off",
      "@stylistic/no-mixed-spaces-and-tabs": "error",
      "@stylistic/no-multi-spaces": "error",
      "@stylistic/no-multiple-empty-lines": ["error", { max: 8, maxBOF: 8, maxEOF: 8 }],
      "@stylistic/no-tabs": "error",
      "@stylistic/no-trailing-spaces": ["error", { skipBlankLines: true, ignoreComments: true }],
      // '2 .toFixed()' - is ok
      "@stylistic/no-whitespace-before-property": "off",
      
      "@stylistic/nonblock-statement-body-position": ["error", "beside"],
      
      "@stylistic/object-curly-newline": ["error", { consistent: true }],
      "@stylistic/object-curly-spacing": ["error", "always", { emptyObjects: "always" }],
      "@stylistic/object-property-newline": "off",
      
      // 'off' - Any format is acceptable
      "@stylistic/one-var-declaration-per-line": "off",
      // 'off' - Too complex & situative rule (ternary, TS multiline union types, ...)
      "@stylistic/operator-linebreak": "off",
      
      // 'off' - Developer decides for better readability
      "@stylistic/padded-blocks": "off",
      //'@stylistic/padded-blocks': ['error', 'never', { allowSingleLineBlocks: true }],
      
      // 'off' - Developer decides for better readability
      "@stylistic/padding-line-between-statements": "off",
      
      // 'off' - Developer decides for better readability
      "@stylistic/quote-props": "off",
      "@stylistic/quotes": ["error", "double", {
        avoidEscape: true,
        allowTemplateLiterals: "always",
      }],
      
      "@stylistic/rest-spread-spacing": ["error", "never"],
      
      "@stylistic/semi": ["error", "never"],
      "@stylistic/semi-spacing": ["error", { before: false, after: true }],
      "@stylistic/semi-style": ["error", "first"],
      
      "@stylistic/space-before-blocks": ["error", "always"],
      "@stylistic/space-before-function-paren": ["error", {
        anonymous: "never",
        named: "never",
        asyncArrow: "always",
        catch: "always",
      }],
      // 'off' - Developer decides for better readability
      "@stylistic/space-in-parens": "off",
      "@stylistic/space-infix-ops": ["error", { int32Hint: false }],
      "@stylistic/space-unary-ops": ["error", { words: true, nonwords: false }],
      // 'off' - Excessive cognitive load
      "@stylistic/spaced-comment": "off",
      //'@stylistic/spaced-comment': ['error', 'always', { block: { balanced: true } }],
      "@stylistic/switch-colon-spacing": ["error", { before: false, after: true }],
      
      "@stylistic/template-curly-spacing": ["error", "never"],
      "@stylistic/template-tag-spacing": ["error", "never"],
      
      "@stylistic/type-annotation-spacing": ["error", {
        before: false, after: true,
        overrides: {
          questionMark: { before: false, after: false },
        },
      }],
      "@stylistic/type-generic-spacing": ["error", { before: false, after: false }],
      "@stylistic/type-named-tuple-spacing": ["error"],
      
      "@stylistic/wrap-iife": ["error", "inside", { functionPrototypeMethods: true }],
      "@stylistic/wrap-regex": "off",
      
      "@stylistic/yield-star-spacing": ["error", { before: false, after: true }],
    },
  },
  
  
  
  globalIgnores([
    "dist/**",
    "dev-dist/**",
  ]),
])
