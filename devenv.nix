{ pkgs, ... }:

{
  packages = [ pkgs.nodejs_24 ];

  enterTest = ''
    npm run test:unit
  '';
}
