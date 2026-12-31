/** Where a function of the application that fails is told. */
export type Report = (error: unknown) => void;

/** Runs a check that calls a function of the application. One that fails gives `failed`. */
export function guarded<Answer>(check: () => Answer, failed: Answer, onError?: Report): Answer {
  try {
    return check();
  } catch (error) {
    if (onError) onError(error);
    return failed;
  }
}
