import { expect, test } from "bun:test";
import { createPersistenceGuard } from "./persistence";

function fakeStorage(answer: () => Promise<boolean>) {
  let calls = 0;
  return {
    calls: () => calls,
    storage: {
      persist() {
        calls += 1;
        return answer();
      },
    },
  };
}

test("resolves false when the browser has no storage manager", async () => {
  const ensure = createPersistenceGuard(undefined);
  expect(await ensure()).toBe(false);
});

test("requests persistence and reports the browser's answer", async () => {
  const granted = fakeStorage(() => Promise.resolve(true));
  expect(await createPersistenceGuard(granted.storage)()).toBe(true);

  const denied = fakeStorage(() => Promise.resolve(false));
  expect(await createPersistenceGuard(denied.storage)()).toBe(false);
});

test("asks the browser only once across repeated saves", async () => {
  const fake = fakeStorage(() => Promise.resolve(true));
  const ensure = createPersistenceGuard(fake.storage);

  await Promise.all([ensure(), ensure()]);
  await ensure();
  expect(fake.calls()).toBe(1);
});

test("a rejected request reports false instead of throwing", async () => {
  const fake = fakeStorage(() => Promise.reject(new Error("blocked")));
  const ensure = createPersistenceGuard(fake.storage);
  expect(await ensure()).toBe(false);
});
