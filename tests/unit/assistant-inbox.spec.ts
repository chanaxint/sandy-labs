import { expect, test } from "@playwright/test";
import { isHandover, reachHref, readInbox } from "@/lib/bots/inbox";

const answer = {
  requests: [
    {
      id: 2,
      kind: "Ekibe devir",
      name: null,
      reach: "ali@example.com",
      service: null,
      preference: null,
      detail: "Fatura itirazı",
      status: "new",
      at: "2026-12-14T10:00:00Z",
      conversation: [
        { role: "customer", text: "Faturama itirazım var", at: "2026-12-14T09:59:00Z" },
        { role: "assistant", text: "Konuyu ekibe ilettim.", at: "2026-12-14T10:00:00Z" },
      ],
    },
    { id: 1, kind: "Randevu", name: "Ayşe", reach: "0555 111 22 33", service: "Fön", preference: "Cuma", detail: null, status: "done", at: "2026-12-13T10:00:00Z", conversation: [] },
  ],
  new: 1,
  more: false,
};

test("the engine's inbox is read only in its own shape", () => {
  const inbox = readInbox(answer);
  expect(inbox?.requests.map((r) => r.id)).toEqual([2, 1]);
  expect(isHandover(inbox!.requests[0])).toBe(true);
  expect(isHandover(inbox!.requests[1])).toBe(false);
  // Extra fields are dropped, long text is cut, a bad conversation doesn't hide the request.
  const odd = readInbox({
    ...answer,
    requests: [{ ...answer.requests[0], contact: "secret-session", detail: "x".repeat(5000), conversation: [{ role: "system", text: "internal", at: "" }] }],
  });
  expect(odd?.requests[0]).not.toHaveProperty("contact");
  expect(odd?.requests[0].detail).toHaveLength(1000);
  expect(odd?.requests[0].conversation).toEqual([]);
  // Wrong shapes are refused whole.
  expect(readInbox(null)).toBeNull();
  expect(readInbox({ ...answer, new: -1 })).toBeNull();
  expect(readInbox({ ...answer, requests: [{ ...answer.requests[0], status: "deleted" }] })).toBeNull();
  expect(readInbox({ ...answer, requests: [{ ...answer.requests[0], id: "1; drop" }] })).toBeNull();
});

test("a visitor's phone or e-mail becomes a safe link, anything else stays text", () => {
  expect(reachHref("0555 111 22 33")).toBe("tel:+905551112233");
  expect(reachHref("+90 (555) 111-22-33")).toBe("tel:+905551112233");
  expect(reachHref("ali@example.com")).toBe("mailto:ali@example.com");
  expect(reachHref("javascript:alert(1)")).toBeNull();
  expect(reachHref("call me tomorrow")).toBeNull();
  expect(reachHref(null)).toBeNull();
});
