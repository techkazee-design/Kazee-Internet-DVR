"""
Run this once to create Stripe products and print the price IDs.
Usage: python setup_stripe.py sk_test_YOUR_SECRET_KEY
"""
import sys
import stripe

if len(sys.argv) < 2:
    print("Usage: python setup_stripe.py sk_test_YOUR_SECRET_KEY")
    sys.exit(1)

stripe.api_key = sys.argv[1]

print("Creating Stripe products...")

# Monthly
monthly_product = stripe.Product.create(name="Kazee Premium Monthly")
monthly_price = stripe.Price.create(
    product=monthly_product.id,
    unit_amount=499,        # $4.99 in cents
    currency="usd",
    recurring={"interval": "month"},
)

# Yearly
yearly_product = stripe.Product.create(name="Kazee Premium Yearly")
yearly_price = stripe.Price.create(
    product=yearly_product.id,
    unit_amount=2999,       # $29.99 in cents
    currency="usd",
    recurring={"interval": "year"},
)

print("\n✅ Done! Add these to Railway Variables:\n")
print(f"STRIPE_MONTHLY_PRICE_ID = {monthly_price.id}")
print(f"STRIPE_YEARLY_PRICE_ID  = {yearly_price.id}")
print("\nCopy these two values into Railway → Variables")
