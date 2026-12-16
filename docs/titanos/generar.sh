# Saca las imágenes para Titan OS con Chrome sin ventana. Uso (Git Bash, desde esta carpeta): bash generar.sh
C="/c/Program Files/Google/Chrome/Application/chrome.exe"
AQUI="$(pwd -W)"
sacar() { # nombre ancho alto pieza [fondo]
  "$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size="$2,$3" \
    --default-background-color="${5:-0A0E1AFF}" --screenshot="$AQUI/$1" "file:///$AQUI/fuente.html?pieza=$4" >/dev/null 2>&1
}
sacar icono-principal-1024x1024.png 1024 1024 icono
sacar icono-tienda-1920x1080.png 1920 1080 tienda
sacar logo-transparente.png 2300 1000 logo 00000000
sacar fondo-3840x2160.png 3840 2160 fondo
# Captura: la página publicada, tal como se ve
"$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=1920,1080 --virtual-time-budget=20000 \
  --screenshot="$AQUI/captura-1920x1080.png" "https://sandy7222.github.io/sandytv/p/" >/dev/null 2>&1
