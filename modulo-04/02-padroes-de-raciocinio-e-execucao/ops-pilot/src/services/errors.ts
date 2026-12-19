export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class ServiceNotFoundError extends DomainError {
  constructor(service: string) {
    super(`Serviço não encontrado: ${service}`);
  }
}

export class IncidentNotFoundError extends DomainError {
  constructor(id: number) {
    super(`Incidente não encontrado: ${id}`);
  }
}

export class IncidentAlreadyResolvedError extends DomainError {
  constructor(id: number) {
    super(`Incidente ${id} já está resolvido`);
  }
}
