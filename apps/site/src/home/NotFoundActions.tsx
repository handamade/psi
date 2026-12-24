import { Button, IconSearch, ToastProvider } from "@handamade/psi-react";

import { AnnounceBridge } from "../components/AnnounceBridge";
import { openSearch } from "../lib/search";

/** The ways on from a wrong address. The page's one announcer is here, for the
 * search's result count, as CanopyIsland has the homepage's. */
export function NotFoundActions() {
  return (
    <ToastProvider placement="bottom-end">
      <AnnounceBridge />
      <div className="not-found-actions">
        <Button variant="accent" size={40} href="/docs/">Docs</Button>
        <Button variant="neutral-subtle" size={40} href="/docs/components/">Components</Button>
        <Button variant="neutral-subtle" size={40} iconStart={<IconSearch />} onClick={openSearch}>Search</Button>
      </div>
    </ToastProvider>
  );
}
