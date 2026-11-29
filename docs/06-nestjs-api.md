# Dodajanje API-poti v NestJS

Pred implementacijo v [pogodbah API](04-pogodbe-api.md) preveri metodo, pot, lastniško storitev, dostop, odjemalce, vhod in pričakovane odzive. Spremembo, ki vpliva na drugo storitev ali Frontend, uskladi z lastnikom in zapiši v pogodbo. Pri poti `GET /users/{id}` Account uporablja `@Controller('users')` in `@Get(':id')`, dogovorjena javna pot na Gatewayu pa je `GET /api/users/{id}`. Interne operacije odjemalci kličejo neposredno po omrežju Compose. JWT in preverjanje vlog sledita v [mejniku za nalogo 3](07-nacrt.md#ločen-mejnik-za-jwt).

## Razporeditev kode

V `services/<app>/src` poišči obstoječi modul za isti vir. Ko vir dobi svoj modul, uporabi na primer `users/users.module.ts`, `users/users.controller.ts`, `users/users.service.ts` in imenik `users/dto/` za razrede DTO. Imena datotek so v obliki `kebab-case`, razredi v `PascalCase`, polja JSON in imena parametrov pa v `camelCase`. Uporabi angleške identifikatorje ter slovenske opise in uporabniška sporočila.

| Sloj | Odgovornost |
|---|---|
| Controller | Deklarira pot, sprejme validiran vhod, pokliče storitev in določi HTTP-odziv. |
| Service | Izvede domenska pravila in poizvedbe v lastni bazi. Za podatke drugih storitev uporabi njihov dokumentirani HTTP API. |
| DTO | Opiše telo zahteve, poizvedbene parametre ali obliko odgovora. Odziv naj izrecno navede dovoljena polja. |
| Module | Registrira controller in ponudnike ter uvozi potrebne module. Domenski modul dodaj v `imports` aplikacijskega `AppModule`. |

Primer razporeditve HTTP-dekoratorjev v ogrodju je [zdravstveni pregled Accounta](../services/account/src/health.controller.ts). Če si statična in dinamična pot delita predpono, v istem controllerju registriraj statično pot prej, na primer `/foods/sample` pred `/foods/:id`. [NestJS Controllers](https://docs.nestjs.com/controllers)

## Validacija in OpenAPI

- Telo zahteve in sestavljene poizvedbe opiši z razredi, ki imajo dekoratorje `class-validator`. DTO uvozi kot razred, ker ga Nest potrebuje med izvajanjem. Za parameter poti uporabi ustrezen pipe, na primer `ParseUUIDPipe` ali `ParseIntPipe`. Pri poizvedbah določi pretvorbo tipov, dovoljene vrednosti, meje in privzete vrednosti po pogodbi.
- Ko aplikacija dobi prvi vhodni DTO, dodaj `class-validator` in `class-transformer` v njen npm workspace. Za Account je ukaz `npm install -w @caloriesort/account class-validator class-transformer`. V `main.ts` nastavi `app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))`. Vhodna polja DTO morajo imeti validacijski dekorator. Nastavitev preveri tudi na obstoječih poteh aplikacije. [NestJS Validation](https://docs.nestjs.com/techniques/validation)
- Za dokumentacijo uporabi `@ApiTags`, `@ApiOperation`, `@ApiParam` oziroma `@ApiQuery`, kjer moraš opisati parametre, in `@ApiProperty` oziroma `@ApiPropertyOptional` na DTO-jih. Z dekoratorji odzivov navedi dejanske statuse in, kjer odziv ima telo, njegovo obliko. Preveri ujemanje zahtevnosti polj, formatov in dovoljenih vrednosti med validacijo in OpenAPI. Specifikacijo ustvari obstoječi Swagger v `main.ts`. [NestJS Types and Parameters](https://docs.nestjs.com/openapi/types-and-parameters) · [NestJS Operations](https://docs.nestjs.com/openapi/operations)

| Odziv | Dogovor |
|---|---|
| `200 OK` | Branje ali uspešna sprememba z odzivnim telesom. Če pogodba določa drug status od privzetega v NestJS, ga nastavi izrecno. |
| `201 Created` | Ustvarjen vir. NestJS ta status privzeto uporabi za POST. Pri ponovitvi upoštevaj pogodbo operacije, na primer `200` za enako ponovno oddajo rezultata. |
| `204 No Content` | Uspeh brez telesa, kadar tako določa pogodba. Nastavi `@HttpCode(HttpStatus.NO_CONTENT)` in dodaj `@ApiNoContentResponse()`. |
| `400`, `404`, `409` | Neveljaven vhod, manjkajoč vir ali konflikt s trenutnim stanjem, na primer podvojeno uporabniško ime. Uporabi ustrezno NestJS izjemo in dokumentiraj dejanski odziv. |

## Vzorec za javni profil

Primer prikazuje načrtovani `GET /users/{id}` v Accountu. `UsersService` je ponudnik v `UsersModule`, njegova metoda `findPublicProfile(id)` pa prebere profil iz baze Accounta in vrne `null`, kadar račun ne obstaja.

`users/dto/public-user-response.dto.ts`

```ts
import { ApiProperty } from '@nestjs/swagger';

export class PublicUserResponseDto {
  @ApiProperty({ format: 'uuid', example: '00000000-0000-4000-8000-000000000001' })
  id!: string;

  @ApiProperty({ example: 'ana' })
  username!: string;
}
```

`users/users.controller.ts`

```ts
import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { PublicUserResponseDto } from './dto/public-user-response.dto';
import { UsersService } from './users.service';

@ApiTags('Uporabniki')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Preberi javni profil' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: PublicUserResponseDto })
  @ApiBadRequestResponse({ description: 'ID uporabnika ni veljaven UUID.' })
  @ApiNotFoundResponse({ description: 'Uporabnik ne obstaja.' })
  async getPublicProfile(
    @Param('id', new ParseUUIDPipe({
      exceptionFactory: () => new BadRequestException('ID uporabnika ni veljaven UUID.'),
    })) id: string,
  ): Promise<PublicUserResponseDto> {
    const user = await this.usersService.findPublicProfile(id);
    if (!user) {
      throw new NotFoundException('Uporabnik ne obstaja.');
    }

    return { id: user.id, username: user.username };
  }
}
```

Registracija v `users/users.module.ts`

```ts
import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({ controllers: [UsersController], providers: [UsersService] })
export class UsersModule {}
```

V `AppModule` dodaj `UsersModule` v `imports`. Pri operacijah pisanja sprejmi vhodni DTO prek `@Body()` in ga validiraj z `ValidationPipe`. Spodnji DTO za nastavitev blokade zahteva polje `isBanned` z logično vrednostjo.

```ts
import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetUserStatusDto {
  @ApiProperty({ description: 'Ali je račun blokiran.', example: true })
  @IsBoolean({ message: 'Polje isBanned mora biti logična vrednost.' })
  isBanned!: boolean;
}
```

## Preverjanje nove poti

1. Iz korena zgradi prizadeto aplikacijo, na primer `npm run build -w @caloriesort/account`, in jo zaženi po [lokalnem vodiču](05-lokalni-razvoj.md). V `/openapi.json` preveri metodo, pot, vhod, odzive in njihove sheme. Za interaktivni preizkus uporabi `/docs` iste aplikacije.
2. Pošlji veljavno zahtevo in vsaj eno zahtevo za vsak dokumentirani pričakovani neuspeh. Pri vzorcu preveri `200` za obstoječi profil, `400` za neveljaven UUID in `404` za veljaven UUID brez računa. Pri `200` preveri, da odgovor vsebuje samo `id` in `username`.
3. Pred oddajo zaženi ustrezne teste. Pri omrežni spremembi preizkusi klic iz dejanskega odjemalca v Compose. Če je pot javna, preveri še dogovorjeno kombinacijo metode in poti prek Gatewaya ter njegov OpenAPI.
