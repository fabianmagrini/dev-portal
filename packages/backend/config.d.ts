/**
 * Config schema for settings this backend adds on top of Backstage's own.
 * Backstage validates app-config against it at startup and in
 * `backstage-cli config:check`, so a typo or wrong type fails fast.
 */
export interface Config {
  /** Settings for the demo-only `idp:*` scaffolder actions. */
  idpDemo?: {
    /**
     * Where `idp:publish:local` writes generated repositories, and the only
     * directory `idp:catalog:register-local` will register files from.
     * Relative paths resolve against the backend's working directory
     * (packages/backend in development). Defaults to `../../generated`.
     */
    outputDir?: string;
  };
}
