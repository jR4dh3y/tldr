type Props = {
  loggedIn: boolean;
  qr: string | null;
  serviceError: string | null;
};

export function LoginSection({ loggedIn, qr, serviceError }: Props) {
  return (
    <section>
      <h2 className="text-lg font-semibold mb-3">WhatsApp Login</h2>
      {!loggedIn ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Open WhatsApp on your phone → Menu → Linked devices → Link a device, then scan the QR below.</p>
          {qr ? (
            <img src={qr} alt="QR" className="w-64 h-64 rounded-md border shadow-sm mx-auto" />
          ) : (
            <p className="text-sm text-muted-foreground">Waiting for QR…</p>
          )}
          {serviceError && <p className="text-red-600 text-sm">{serviceError}</p>}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Connected.</p>
      )}
    </section>
  );
}
