
"""Small exact portfolio-selection examples using independent variances."""
from typing import Annotated, Literal
from pydantic import BaseModel, Field, FiniteFloat, model_validator
from .qubo import Builder, Coefficient


class Portfolio(BaseModel):
    problem: Literal["portfolio"]
    returns: list[Coefficient] = Field(min_length=2, max_length=16)
    variances: list[Annotated[FiniteFloat, Field(ge=0, le=1000)]] = Field(min_length=2, max_length=16)
    picks: int = Field(ge=1, le=16)
    risk: float = Field(default=1, ge=0, le=10)

    @model_validator(mode="after")
    def limit(self):
        if self.picks > len(self.returns) or len(self.returns) != len(self.variances):
            raise ValueError("Use one variance per asset and choose no more than the asset count.")
        return self


def solve_portfolio(request):
    q = Builder(len(request.returns))
    q.linear = [request.risk*v-r for r,v in zip(request.returns,request.variances)]
    q.cardinality(range(len(q.linear)),request.picks,1+sum(abs(w) for w in q.linear))
    result = q.solve()
    return {**result,"selected":[i for i,b in enumerate(result["assignment"]) if b],
            "model":"illustrative independent variances; not investment advice"}
