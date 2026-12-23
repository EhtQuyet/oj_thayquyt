# Máy chấm cho máy phát triển: go-judge kèm trình biên dịch. Ghim cả digest để image không đổi ngầm.
FROM criyle/go-judge:v1.14.2@sha256:f364e32903a4ed8fb8cfb7cc365a8513ac5e7edafa864c34eff94e0ff9e26874
RUN apt-get update \
  && apt-get install -y --no-install-recommends g++ python3 \
  && rm -rf /var/lib/apt/lists/*
