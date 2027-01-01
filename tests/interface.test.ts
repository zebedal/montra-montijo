import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

const sources = ["app", "components"]
  .flatMap((folder) =>
    readdirSync(folder, { recursive: true, encoding: "utf8" }).map(
      (file) => `${folder}/${file}`
    )
  )
  .filter((file) => file.endsWith(".tsx"))
  .map((file) => ({ file, source: readFileSync(file, "utf8") }));

test("o ano dos direitos de autor não está escrito à mão", () => {
  for (const { file, source } of sources) {
    assert.doesNotMatch(source, /©\s*20\d\d/, file);
  }
});

test("uma animação que espera por entrar no ecrã usa o LottieAnimation", () => {
  // O autoplay do DotLottieReact só conta ao criar: mudá-lo depois não a arranca.
  for (const { file, source } of sources) {
    assert.doesNotMatch(source, /<DotLottieReact[^>]*autoplay=\{/, file);
  }
});
