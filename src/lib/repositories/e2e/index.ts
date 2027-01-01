import { randomUUID } from 'node:crypto';
import type {
  AnnouncementDTO, CategoryDTO, CollegeDTO, CommentDTO, DepartmentDTO,
  StatisticManageDTO, StudyDTO, UserDTO,
} from '@/types/api';
import type {
  AnnouncementRepository, CategoryRepository, CollegeRepository, CommentFilters,
  CommentRepository, CreateStudyInput, DepartmentRepository, StatisticRepository,
  StudyFilters, StudyRepository, UserRepository,
} from '../interfaces';
import comments from './fixtures/comments.json';
import studies from './fixtures/studies.json';
import departments from './fixtures/departments.json';
import colleges from './fixtures/colleges.json';
import categories from './fixtures/categories.json';
import statistics from './fixtures/statistics.json';
import announcements from './fixtures/announcements.json';
import users from './fixtures/users.json';

class FixtureStore<T extends { id: string | number }> {
  protected items: T[];

  constructor(seed: T[], private readonly makeId: () => T['id']) {
    this.items = structuredClone(seed);
  }

  async findAll(): Promise<T[]> {
    return structuredClone(this.items);
  }

  async create(data: Omit<T, 'id'>): Promise<T> {
    const item = { ...data, id: this.makeId() } as T;
    this.items.push(item);
    return structuredClone(item);
  }

  async update(id: T['id'], data: Partial<Omit<T, 'id'>>): Promise<T | null> {
    const index = this.items.findIndex((item) => item.id === id);
    if (index < 0) return null;
    this.items[index] = { ...this.items[index], ...data };
    return structuredClone(this.items[index]);
  }

  async delete(id: T['id']): Promise<boolean> {
    const index = this.items.findIndex((item) => item.id === id);
    if (index < 0) return false;
    this.items.splice(index, 1);
    return true;
  }
}

function nextNumber(seed: Array<{ id: number }>) {
  let next = Math.max(0, ...seed.map((item) => item.id)) + 1;
  return () => next++;
}

class FixtureComments extends FixtureStore<CommentDTO> implements CommentRepository {
  async findAll(filters?: CommentFilters) {
    return (await super.findAll()).filter((item) =>
      (!filters?.college || item.department === filters.college) &&
      (!filters?.department || item.in_maj === filters.department) &&
      (!filters?.year || String(item.year) === filters.year) &&
      (!filters?.category || item.category === filters.category) &&
      (filters?.confirm === undefined || item.confirm === String(filters.confirm))
    );
  }

  async findById(id: number) {
    return (await super.findAll()).find((item) => item.id === id) ?? null;
  }

  async confirm(id: number) {
    return this.update(id, { confirm: 'true' });
  }
}

class FixtureStudies extends FixtureStore<StudyDTO> implements StudyRepository {
  async findAll(filters?: StudyFilters) {
    return (await super.findAll()).filter((item) =>
      (!filters?.category || item.category.some((category) =>
        category.id === filters.category || category.name === filters.category)) &&
      (!filters?.year || String(item.year) === filters.year) &&
      (filters?.confirm === undefined || item.confirm === String(filters.confirm))
    );
  }

  async findById(id: string) {
    return (await super.findAll()).find((item) => item.id === id) ?? null;
  }

  async create(data: CreateStudyInput): Promise<StudyDTO> {
    const id = randomUUID();
    const item: StudyDTO = {
      ...data, id,
      otherStat: data.otherStat.map((stat) => ({ ...stat, id: stat.id ?? randomUUID(), study_id: id })),
    };
    this.items.push(item);
    return structuredClone(item);
  }

  async confirm(id: string) {
    return this.update(id, { confirm: 'true' });
  }
}

const userFixtures = users as Array<UserDTO & { password: string }>;
const userRepository: UserRepository = {
  async findByEmail(email) {
    return structuredClone(userFixtures.find((user) => user.email === email) ?? null);
  },
};

export const e2eRepositories = {
  comments: new FixtureComments(comments as CommentDTO[], nextNumber(comments)),
  studies: new FixtureStudies(studies as StudyDTO[], randomUUID),
  departments: new FixtureStore<DepartmentDTO>(departments, nextNumber(departments)),
  colleges: new FixtureStore<CollegeDTO>(colleges, nextNumber(colleges)),
  categories: new FixtureStore<CategoryDTO>(categories, randomUUID),
  statistics: new FixtureStore<StatisticManageDTO>(statistics, randomUUID),
  announcements: new FixtureStore<AnnouncementDTO>(announcements, nextNumber(announcements)),
  users: userRepository,
} satisfies {
  comments: CommentRepository;
  studies: StudyRepository;
  departments: DepartmentRepository;
  colleges: CollegeRepository;
  categories: CategoryRepository;
  statistics: StatisticRepository;
  announcements: AnnouncementRepository;
  users: UserRepository;
};
