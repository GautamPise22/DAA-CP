from . import apriori, eclat, fp_growth

MINERS = {"apriori": apriori.mine, "eclat": eclat.mine, "fp_growth": fp_growth.mine}
