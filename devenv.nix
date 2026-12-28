{ pkgs, ... }:

{
  packages = [
    pkgs.nodejs_24
    (pkgs.ruby.withPackages (gems: [ gems.kramdown-rfc2629 ]))
    pkgs.xml2rfc
  ];

  env = pkgs.lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
    PROMPTTO_CHROMIUM = "${pkgs.chromium}/bin/chromium";
  };

  scripts.build-draft.exec = ''
    set -eu
    mkdir -p dist
    src=docs/draft-romanko-promptto.md
    out=dist/$(awk '/^docname:/ {print $2}' "$src")
    kramdown-rfc "$src" > "$out.xml"
    xml2rfc --text --html "$out.xml"
  '';

  enterTest = ''
    npm run test:unit
  '';
}
