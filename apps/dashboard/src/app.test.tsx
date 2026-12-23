import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { App } from "./app.tsx";
import "./styles.css";

describe("the bare dashboard", () => {
  it("names itself and links to its source", async () => {
    const screen = await render(<App />);

    await expect
      .element(screen.getByRole("heading", { level: 1 }))
      .toHaveTextContent("STM32 Telemetry");
    await expect
      .element(screen.getByRole("link", { name: "Source on GitHub" }))
      .toHaveAttribute("href", "https://github.com/maksim-pokhiliy/stm32-telemetry-host");
  });

  it("is styled by Tailwind in a real browser", async () => {
    const screen = await render(<App />);

    await expect
      .element(screen.getByRole("heading", { level: 1 }))
      .toHaveStyle({ fontWeight: "600" });
  });
});
