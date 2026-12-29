# InkDigit

[Draw a digit](https://carlosrcardoza.uk/labs/inkdigit/) · [Portfolio](https://carlosrcardoza.uk/#labs) · English / Español

Draw one digit, then lift the pen. Add a second stroke, undo it or clear the pad. The sample 7 is a geometric path. Every stroke stays in this browser.

## What the classifier sees

The app fits the strokes inside a 20-pixel box, adjusts the ink’s center of mass and rasterizes two pen widths at 4× resolution. It averages the two logit vectors before softmax. The three bars rank classes. Scores are not calibrated probabilities.

## Model selection

Run `python -m pip install torch==2.16.0 numpy==2.6.0` with Python 3.13, then `python train.py`. The script downloads [MNIST](https://www.tensorflow.org/datasets/catalog/mnist) by LeCun, Cortes and Burges from the Keras mirror and checks its SHA-256. An existing archive can be passed as the first argument. Training runs on CPU. Version or hardware changes may affect results.

We split the 60,000 training images into 55,000 training and 5,000 validation samples with seed 21. Each candidate trains for five epochs. Selection maximizes the mean accuracy on the clean and perturbed versions of the same validation images.

| Model | Clean | Affine and stroke variations |
| --- | ---: | ---: |
| Dense | 97.26% | 80.62% |
| CNN | 98.80% | 94.58% |
| CNN trained with augmentation | 98.70% | 97.56% |

The winning network reached **98.75%** on the separate 10,000-image MNIST test set. The exported JavaScript forward pass also got 9,875 right. This measures preprocessed MNIST images. There is no measured accuracy for visitors’ handwriting. A browser regression uses ten synthetic paths each at three positions or scales. They are repeated shapes, not independent writers.

## En español

Dibuja un dígito con el dedo o el ratón. Puedes levantarlo y añadir trazos. La red reconoce un dígito por vez. Las imágenes de prueba de MNIST y los trazos generados no representan todas las formas de escribir. Usa Deshacer para corregir el último trazo.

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
