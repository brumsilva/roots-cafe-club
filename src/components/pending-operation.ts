// Remembers the idempotency key of an operation whose outcome is unknown (lost response or server
// error), so pressing the button again cannot record the same stamps twice.
export class PendingOperation {
  private current: { signature: string; key: string } | null = null;

  keyFor(signature: string) {
    if (this.current?.signature !== signature) this.current = { signature, key: crypto.randomUUID() };
    return this.current.key;
  }

  // Call once the result is known: a definitive response, or the card's balance read again.
  settle() { this.current = null; }
}
