export class BrokerApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "BrokerApiError";
    this.status = status;
  }
}
