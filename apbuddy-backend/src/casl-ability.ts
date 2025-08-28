export type Action = string;
export type Subject = string;
export type Rule = [Action, Subject];

export class Ability {
  constructor(private rules: Rule[]) {}

  can(action: Action, subject: Subject): boolean {
    return this.rules.some(
      ([a, s]) => (a === action || a === 'manage') && (s === subject || s === 'all'),
    );
  }
}

export class AbilityBuilder {
  private rules: Rule[] = [];
  can(action: Action, subject: Subject) {
    this.rules.push([action, subject]);
  }
  build() {
    return new Ability(this.rules);
  }
}
