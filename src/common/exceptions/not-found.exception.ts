export class NotFoundException extends Error {
  constructor(resource: string, identifier: string | number) {
    super(`${resource} not found: ${identifier}`);
    this.name = 'NotFoundException';
  }
}
