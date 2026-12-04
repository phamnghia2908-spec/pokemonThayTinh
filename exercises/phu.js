watchmedo auto-restart --pattern="*.html;*.js;*.css" --recursive -- python3 -m http.server 8080

cd ~/workspace
git add -A
git diff --cached --name-only | grep -E "keys\.js|make-keys\.js|play-config\.js"
git commit -m "Cap nhat du an Pokemon 3D - 04/12"
git push origin main