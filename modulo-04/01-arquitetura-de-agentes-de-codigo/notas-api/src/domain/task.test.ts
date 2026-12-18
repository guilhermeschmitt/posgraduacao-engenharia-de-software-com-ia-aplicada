import assert from "node:assert/strict";
import { test } from "node:test";
import { CreateTaskInputSchema, TaskFilterSchema, TaskIdParamSchema, TaskTitleSchema } from "./task.js";

test("remove espaços nas pontas do título", () => {
  assert.equal(TaskTitleSchema.parse("  comprar café \n"), "comprar café");
});

test("rejeita título ausente, vazio ou só com espaços", () => {
  for (const input of [{}, { title: "" }, { title: "   " }]) {
    assert.equal(CreateTaskInputSchema.safeParse(input).success, false);
  }
});

test("aceita 200 code points após o trim e rejeita 201", () => {
  for (const char of ["a", "😀"]) {
    assert.equal(TaskTitleSchema.safeParse(` ${char.repeat(200)} `).success, true);
    assert.equal(TaskTitleSchema.safeParse(char.repeat(201)).success, false);
  }
});

test("rejeita campo extra na criação", () => {
  assert.equal(CreateTaskInputSchema.safeParse({ title: "a", extra: 1 }).success, false);
});

test("converte id textual válido e rejeita mal formado", () => {
  assert.equal(TaskIdParamSchema.parse("42"), 42);
  for (const id of ["abc", "0", "-1", "01", "1.5", "", " 1", "9007199254740992"]) {
    assert.equal(TaskIdParamSchema.safeParse(id).success, false, id);
  }
});

test("filtro usa all por padrão e rejeita valor desconhecido", () => {
  assert.equal(TaskFilterSchema.parse(undefined), "all");
  assert.equal(TaskFilterSchema.parse("done"), "done");
  assert.equal(TaskFilterSchema.safeParse("todas").success, false);
});
