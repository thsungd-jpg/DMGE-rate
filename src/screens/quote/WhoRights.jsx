import React from "react";
import { Chip, Desc, Group, Row, useDescribe } from "../../world/controls";
import { CLIENT, EXCLUSIVITY, NOT_SET, TERM, USAGE, usageLabel } from "./describe";
import { PSelect } from "../../components/ui";
import { clientAdjustment, clientMods, hasLicensing, usageRightsMods, usageTermMods } from "../../utils/pricing";

// Step 4: who is paying. Step 5: how the work will be used.

export function WhoStation({ ctx }) {
  const { clients, form, guest, selectedClientId, set, setForm, setPrice, setSelectedClientId } = ctx;
  const [d, peek] = useDescribe();
  // a saved client with its own rate is priced by that rate, in place of the client type's; the step says so beside the types
  const picked = clients.find((c) => c.id === selectedClientId);
  const own = picked ? clientAdjustment(form.clientType, picked.rateMultiplier) : null;
  return (
    <>
      <div className="qw-in"><Group label="Client type">
        <Row>{Object.entries(clientMods).map(([k, v]) => <Chip key={k} tone="blue" on={form.clientType === k} sub={`×${v}`} onClick={() => set("clientType")(form.clientType === k ? null : k)} {...peek({ name: k, text: CLIENT[k] })}>{k}</Chip>)}</Row>
        <Desc d={d} selected={form.clientType ? { name: form.clientType, text: CLIENT[form.clientType] } : NOT_SET} tone="blue" />
      </Group></div>
      {/* saved clients need an account, so a guest is not offered a list of none; with no clients yet the step says where they come from instead of a
          one-line menu ("No saved client" and nothing else) */}
      {!guest && clients.length === 0 && (
        <div className="qw-in"><div className="qw-group">
          <p className="qw-lab">Quote for</p>
          <p className="qw-small">No saved clients yet. Add one in Clients and it appears here, with its own rate multiplier and preferences.</p>
        </div></div>
      )}
      {!guest && clients.length > 0 && <div className="qw-in"><Group label="Quote for" hint="A saved client brings their preferences, and their own rate if they have one.">
        <PSelect
          label="Quote for"
          value={selectedClientId}
          onChange={(id) => {
            setSelectedClientId(id);
            const c = clients.find((cl) => cl.id === id);
            if (c) setForm((f) => ({ ...f, complexity: c.preferredComplexity, usage: c.preferredUsageRights, clientType: c.preferredClientType }));
            setPrice(null);
          }}
          options={[{ label: "No saved client", value: "" }, ...clients.map((c) => ({ label: `${c.name} (×${+clientAdjustment(c.preferredClientType, c.rateMultiplier).mult.toFixed(2)})`, value: c.id }))]}
          iconType="none"
        />
        {own?.own && <p className="qw-small" role="status">{picked.name} has their own rate, ×{+own.mult.toFixed(2)}, so it is used in place of the client type's.</p>}
      </Group></div>}
    </>
  );
}

export function RightsStation({ ctx, patch }) {
  const { category, form, role, set } = ctx;
  // a quote with no term picked yet shows (and prices) "1 year"; one whose term was clicked off (null) has none
  const licensing = hasLicensing(category, role.name), term = form.usageTerm === null ? null : form.usageTerm || "1 year";
  const [du, peekU] = useDescribe(), [dt, peekT] = useDescribe(), [de, peekE] = useDescribe();
  // Two promises, two names: Sole use (the usage stored as "Exclusive") keeps out everyone but the client; Competitors "Kept out" (form.exclusive) keeps
  // out only the client's competitors, so under Sole use it adds nothing more, and the step says so.
  const exName = form.exclusive ? "Kept out" : "Allowed";
  // A second click clears a choice (null: x1, left off the summary and the invoice). "Allowed" is already the "no" answer, so clicking "Kept out" off
  // returns to it, and it stays picked when clicked itself.
  return (
    <>
      <div className="qw-in"><Group label="Usage rights">
        <Row>{Object.entries(usageRightsMods).map(([k, v]) => <Chip key={k} tone="mint" on={form.usage === k} sub={`×${v}`} onClick={() => set("usage")(form.usage === k ? null : k)} {...peekU({ name: usageLabel(k), text: USAGE[k] })}>{usageLabel(k)}</Chip>)}</Row>
        <Desc d={du} selected={form.usage ? { name: usageLabel(form.usage), text: USAGE[form.usage] } : NOT_SET} tone="mint" />
      </Group></div>
      {licensing && (
        <>
          <div className="qw-in"><Group label="Licence term">
            <Row>{Object.keys(usageTermMods).map((k) => <Chip key={k} tone="lilac" on={term === k} onClick={() => patch({ usageTerm: term === k ? null : k })} {...peekT({ name: k, text: TERM[k] })}>{k}</Chip>)}</Row>
            <Desc d={dt} selected={term ? { name: term, text: TERM[term] } : NOT_SET} tone="lilac" />
          </Group></div>
          <div className="qw-in"><Group label="Competitors" hint={form.usage === "Exclusive" ? "Sole use already keeps competitors out." : undefined}>
            <Row>
              <Chip tone="pink" on={!form.exclusive} onClick={() => patch({ exclusive: false })} {...peekE({ name: "Allowed", text: EXCLUSIVITY.Allowed })}>Allowed</Chip>
              <Chip tone="pink" on={!!form.exclusive} onClick={() => patch({ exclusive: !form.exclusive })} {...peekE({ name: "Kept out", text: EXCLUSIVITY["Kept out"] })}>Kept out</Chip>
            </Row>
            <Desc d={de} selected={{ name: exName, text: EXCLUSIVITY[exName] }} tone="pink" />
          </Group></div>
        </>
      )}
    </>
  );
}
