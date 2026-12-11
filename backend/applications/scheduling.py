
"""Bounded timetable solver with conflicting tasks and per-task availability."""
from typing import Literal
from pydantic import BaseModel, Field, model_validator



class Scheduling(BaseModel):
    problem: Literal["scheduling"]
    slots: int = Field(ge=1,le=6)
    availability: list[list[int]] = Field(min_length=1,max_length=10)
    conflicts: list[tuple[int,int]] = Field(default_factory=list,max_length=45)

    @model_validator(mode="after")
    def valid_indices(self):
        n = len(self.availability)
        for options in self.availability:
            if len(options) > self.slots or len(options) != len(set(options)) or any(not 0<=s<self.slots for s in options):
                raise ValueError("Availability must list unique, valid time slot indices.")
        if any(a==b or not (0<=a<n and 0<=b<n) for a,b in self.conflicts):
            raise ValueError("Each conflict must refer to two different tasks.")
        return self


def solve_schedule(request):
    adjacency=[set() for _ in request.availability]
    for a,b in request.conflicts:
        adjacency[a].add(b)
        adjacency[b].add(a)
    slots=[None]*len(adjacency)

    def search():
        domains=[]
        for task,assigned in enumerate(slots):
            if assigned is None:
                valid=sorted(set(request.availability[task])-{slots[j] for j in adjacency[task]})
                if not valid:
                    return False
                domains.append((len(valid),-len(adjacency[task]),task,valid))
        if not domains:
            return True
        _,_,task,valid=min(domains)
        for slot in valid:
            slots[task]=slot
            if search():
                return True
        slots[task]=None
        return False

    possible=search()
    return {"method":"exact_backtracking","feasible":possible,"slots_by_task":slots if possible else None}
