FROM node:20-alpine
WORKDIR /app
RUN npm install -g serve@14
COPY dist ./dist
EXPOSE 80
ENV PORT=80
CMD ["sh", "-c", "serve -s dist -l 80 --no-clipboard"]
