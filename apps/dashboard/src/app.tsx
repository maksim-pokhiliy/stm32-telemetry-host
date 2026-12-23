const THE_REPOSITORY = "https://github.com/maksim-pokhiliy/stm32-telemetry-host";

export function App() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-4 p-8">
      <h1 className="text-3xl font-semibold">STM32 Telemetry</h1>
      <p>
        The dashboard is being built. It will replay sessions recorded from the board and switch to
        live while the board streams.
      </p>
      <a className="underline" href={THE_REPOSITORY}>
        Source on GitHub
      </a>
    </main>
  );
}
