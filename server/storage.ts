export interface IStorage {
  // Simple interface, no database needed for this task
}

export class MemStorage implements IStorage {
}

export const storage = new MemStorage();
