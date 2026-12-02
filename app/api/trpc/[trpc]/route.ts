/** Retired starter endpoint. The application now uses the documented REST API. */
const retired = () =>
  Response.json(
    {
      error:
        "This starter API has been retired. Use the REST API documented in docs/API.md.",
    },
    { status: 410 },
  );
export { retired as GET, retired as POST };
