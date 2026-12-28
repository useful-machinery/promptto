# Use the same Nixpkgs revision as the development shell.
let
  pin = (builtins.fromJSON (builtins.readFile ./devenv.lock)).nodes.nixpkgs-src.locked;
  pkgs = import (builtins.fetchTree {
    inherit (pin) type owner repo rev narHash;
  }) { config = {}; overlays = []; };
in
pkgs.buildNpmPackage {
  name = "promptto-site";
  nodejs = pkgs.nodejs_24;
  src = pkgs.lib.fileset.toSource {
    root = ./.;
    fileset = pkgs.lib.fileset.unions [
      ./LICENSE
      ./docs/assets/a-bit-of-useful-machinery.svg
      ./package.json
      ./package-lock.json
      ./tsconfig.json
      ./src
      ./resolver
      ./scripts/resolver.js
      ./scripts/size.js
    ];
  };
  npmDeps = pkgs.importNpmLock { npmRoot = ./.; };
  npmConfigHook = pkgs.importNpmLock.npmConfigHook;
  installPhase = ''
    install -Dm444 dist/site/index.html "$out/index.html"
  '';
}
