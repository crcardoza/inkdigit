# InkDigit

Draw a digit and inspect the closest image matches.

[Live demo](https://carlosrcardoza.uk/labs/inkdigit/) · [Portfolio](https://carlosrcardoza.uk/#labs) · English / Español

## Try it

Draw a large centered digit, or select Example 7. Inspect the five nearest grayscale images.

Browser 5-nearest-neighbor classifier. The sample 7 comes from the reference set. Canvas drawings differ from the training distribution.

## Model and attribution

The reference vectors are a stratified subset of [Optical Recognition of Handwritten Digits](https://doi.org/10.24432/C50P49) by E. Alpaydin and C. Kaynak (1998), UCI Machine Learning Repository, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The scikit-learn digits subset is split with seed 21, converted to JSON and bundled for local inference.

Run `python -m pip install scikit-learn==1.9.0` and `python train.py` to rebuild the reference set. The Python baseline scored 97.33% on 450 held-out digits. This measures the dataset split only. Hand-drawn browser input has no measured accuracy.

## En español

Dibuja un dígito y observa las imágenes más parecidas. Dibuja el mismo número centrado y después pequeño en una esquina. Compara los vecinos y explica por qué cambia el resultado.

## Run locally

Requires JDK 21. Run from the repository root.

```sh
javac --release 21 -encoding UTF-8 Labs.java
java Labs 8090
```

Open [127.0.0.1:8090](http://127.0.0.1:8090/). The server binds to loopback. The UI uses native browser JavaScript, HTML and CSS.

## Browser test

Keep the server running. In a second terminal with Node.js 20+ run

```sh
npm install --no-save playwright-core@1.60.0
npx playwright-core install chromium
node test.cjs
```

The test exercises the primary workflow and checks English, Spanish, persistence of the language preference and mobile layout. Set `CHROME` to use an installed Chromium executable.
